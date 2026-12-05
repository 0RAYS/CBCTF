package db

import (
	"fmt"

	"gorm.io/gorm"

	"CBCTF/internal/i18n"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
)

type GroupRepo struct {
	BaseRepo[model.Group]
}

type UpdateGroupOptions struct {
	RoleID      *uint
	Name        *string
	Description *string
}

func (u UpdateGroupOptions) Convert2Map() map[string]any {
	options := make(map[string]any)
	if u.RoleID != nil {
		options["role_id"] = *u.RoleID
	}
	if u.Name != nil {
		options["name"] = *u.Name
	}
	if u.Description != nil {
		options["description"] = *u.Description
	}
	return options
}

func InitGroupRepo(tx *gorm.DB) *GroupRepo {
	return &GroupRepo{
		DB: tx,
	}
}
func (g *GroupRepo) InitDefaultGroups() model.RetVal {
	for _, group := range model.DefaultGroups {
		res := g.DB.Model(&model.Group{}).FirstOrCreate(&group, group)
		if res.Error != nil {
			return model.FailRetVal(i18n.Model.Group.GetError, "Group", fmt.Sprintf("name=%s", group.Name), res.Error)
		}
		savedGroup, ret := g.GetByID(group.ID, GetOptions{Preloads: map[string]GetOptions{"Role": {}}})
		if !ret.OK {
			return ret
		}
		roleName, ok := model.DefaultGroupRoleMap[savedGroup.Name]
		if !ok {
			continue
		}
		role, ret := InitRoleRepo(g.DB).GetByUniqueField("name", roleName)
		if !ret.OK {
			return ret
		}
		if ret = g.Update(savedGroup.ID, UpdateGroupOptions{RoleID: new(role.ID)}); !ret.OK {
			return ret
		}
	}
	return model.SuccessRetVal()
}

func (g *GroupRepo) CountUsers(groupID uint) (int64, model.RetVal) {
	var count int64
	res := g.DB.Model(&model.UserGroup{}).Where("group_id = ?", groupID).Count(&count)
	if res.Error != nil {
		target := fmt.Sprintf("group_id=%d", groupID)
		log.Logger.Warningf("Failed to count group users: %s (target=%s)", res.Error, target)
		return 0, model.FailRetVal(i18n.Model.Group.GetError, "Group", target, res.Error)
	}
	return count, model.SuccessRetVal()
}

func (g *GroupRepo) Delete(idL ...uint) model.RetVal {
	if len(idL) == 0 {
		return model.SuccessRetVal()
	}
	if ret := DeleteUserGroupByGroupID(g.DB, idL...); !ret.OK {
		return ret
	}
	if res := g.DB.Model(&model.Group{}).Where("id IN ?", idL).Delete(&model.Group{}); res.Error != nil {
		target := fmt.Sprintf("id=%v", idL)
		log.Logger.Warningf("Failed to delete Group: %s (target=%s)", res.Error, target)
		return model.FailRetVal(i18n.Model.Group.DeleteError, "Group", target, res.Error)
	}
	return model.SuccessRetVal()
}
